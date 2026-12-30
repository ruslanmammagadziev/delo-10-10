import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {patrolCounts,roadPose} from '../server/chase.mjs';
const store=new Map(),context={window:{},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},addEventListener(){}};
const {window:w}=context;
for(const file of ['town','voice_index','voices','patrol_lines','patrol_draw','pursuit','arrest'])runInNewContext(read('js/village/'+file+'.js','utf8'),context);
const bank=w.KubachiTown.radio,lines=Object.values(w.KubachiPatrolLines).flat();
test('300+ distinct, voiced and indexed new patrol lines',()=>{
  assert(lines.length>=300);
  assert.equal(new Set(lines.map(([s])=>s.toLowerCase().replace(/[^а-яё0-9]/g,''))).size,lines.length);
  const voice=w.KubachiVoices({},{});
  const end=new Map();
  for(const [text,file,start,len] of lines){
    assert.equal(JSON.stringify(voice.find('cop',text)),JSON.stringify([[file,start,len]]));
    assert(len>=500&&len<4200);
    assert((end.get(file)||0)<=start);
    end.set(file,start+len);
  }
  for(const [file,ms] of end){
    const mp3=read('site/audio/'+file+'.mp3');
    assert(mp3.length>=ms*7&&mp3.length<160000,file);
  }
});
test('All client cues are accepted by the server, only up to the final clip',()=>{
  const cue=s=>{const v={x:0,z:0,car:7};roadPose({patrol:{level:2,cue:s,units:[]}},v);return v.patrol.cue};
  assert.deepEqual(Object.keys(bank).sort(),Object.keys(patrolCounts).sort());
  for(const [k,lines] of Object.entries(bank)){
    const n=lines.length;
    assert.equal(patrolCounts[k],n);
    for(let i=0;i<n;i++)assert.equal(cue(k+(i||'')),k+(i||''));
    assert(!cue(k+n));
  }
  for(const id of ['first00','foot999','__proto__','party','car0','run-1','run3!'])assert(!cue(id));
});
test('Reloads do not repeat a line until its event bank is exhausted',()=>{
  const draw=()=>context.KubachiPatrolDeck(bank);
  for(const [key,lines] of Object.entries(bank)){
    const seen=new Set();let last;
    for(let i=0;i<lines.length;i++){last=draw()(key);seen.add(last)}
    assert.equal(seen.size,lines.length);assert.notEqual(draw()(key),last);
  }
  const saved=context.localStorage;context.localStorage=null;
  try{
    const offline=draw();assert(offline('car'));assert(!offline('unknown'));
    assert.equal(new Set(bank.run.map(()=>offline('run'))).size,bank.run.length);
  }finally{context.localStorage=saved}
});

test('A fresh start includes new audio first. Reopening consumes only unused indices across refills',()=>{
  store.clear();
  for(const [key,rows] of Object.entries(bank)){
    let prev=[];
    for(let cycle=0;cycle<4;cycle++){
      const ids=new Set();
      for(let j=0;j<rows.length;j++){
        const id=w.KubachiPatrolDeck(bank)(key);
        assert(!ids.has(id)&&!prev.includes(id),id);ids.add(id);
        if(j<2)assert(w.KubachiPatrolLines[key].some(([text])=>text===rows[+id.slice(key.length)]));
        prev=[id,...prev].slice(0,6);
      }
    }
  }
  for(const bad of ['broken','{"left":[-1],"n":20}','{"left":[99],"n":20}','{"left":[2,2],"n":20}','{"left":[],"recent":42,"n":20}']){
    store.set('kb.patrol.2.run',bad);
    const key=w.KubachiPatrolDeck(bank)('run');
    assert(bank.run[+key.slice(3)]);
  }
});
test('Only eligible chase topics can be mixed and the same car can trigger different calls',()=>{
  const topic=(p,level,first,post,last,rng)=>context.KubachiPatrolTopic({car:0,speed:15,...p},level,first,post,last,rng);
  assert.equal(topic({roadPitch:-.12},2,true),'slope');
  assert.equal(topic({speed:-12,roadPitch:-.12},2,true),'run');
  assert.equal(topic({speed:5},3,true,true),'post');
  for(const [p,level,allowed] of [
    [{},2,['run','first','car','drive']],
    [{speed:2},2,['slow','first','car','drive']],
    [{flatMask:1,roadPitch:-.12},4,['drive','car','flat','help']],
    [{car:7,patrolRide:true},3,['run','first','car','drive','help','siren']],
    [{car:-1,speed:1.6},3,['walk']],[{car:-1,speed:5},4,['foot']],[{speed:0},5,['idle']]
  ]){
    const actual=new Set();
    for(let i=0;i<201;i++){
      const rng=()=>i/201;
      const k=topic(p,level,false,false,'',rng);
      actual.add(k);
      if(allowed.length>1)assert.notEqual(topic(p,level,false,false,k,rng),k);
    }
    assert.deepEqual(actual,new Set(allowed));
  }
});
test('The UAZ at the door uses all theft lines; owner protests do not reset with each game',()=>{
  store.clear();
  for(const [role,group] of [['cop',bank.theft],...Object.entries(w.KubachiTown.owners)]){
    const heard=group.map(()=>w.KubachiPursuit({}, {}, {}, ()=>{}, ()=>{}).protest(role));
    assert.deepEqual(new Set(heard),new Set(group));
  }
});
test('Arrest takes rotate independently, match every hero and can be replayed verbatim by the passenger',()=>{
  const voice=w.KubachiVoices({},{});
  for(let hero=1;hero<=5;hero++)for(const driving of [true,false])for(const car of ['own','stolen','patrol']){
    const state={hero,driving,stolen:car!=='own',patrol:car==='patrol'};
    const count=driving?bank.catch.length+w.KubachiTown.stop[0].length:w.KubachiTown.stop[1].length;
    const starts=new Set();
    store.clear();
    for(let j=0;j<count;j++){
      const line=w.KubachiStopLines(w.KubachiPatrolDeck(bank),state);
      starts.add(line.opening);
      assert.equal(line.takes.length,5);
      const replay=w.KubachiStopLines({pick(){assert.fail('passenger redrew the dialogue')}},state,line.takes);
      assert.deepEqual(replay,line);
      for(const t of [line.opening,line.command,line.answer])assert(voice.find('cop',t),t);
      for(const t of [line.exit,line.request])assert(voice.find('h'+hero,t),t);
      if(!driving)assert(!bank.catch.includes(line.opening));
      if(!state.stolen)assert(!/хозяин|хозяину|УАЗ|чужую/i.test(line.answer));
      if(line.request.includes('станцую'))assert.match(line.answer,/лезгинку|танцор/);
    }
    assert.equal(starts.size,count);
  }
});
