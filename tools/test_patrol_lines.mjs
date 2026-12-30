import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {patrolCounts,roadPose} from '../server/chase.mjs';
const store=new Map(),context={window:{},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},addEventListener(){}};
const {window:w}=context;
for(const file of ['town','voice_index','voices','patrol_lines','pursuit'])runInNewContext(read('js/village/'+file+'.js','utf8'),context);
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
  context.localStorage=null;
  const offline=draw();assert(offline('car'));assert(!offline('unknown'));
});
