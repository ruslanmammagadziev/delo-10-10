import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {runInNewContext} from 'node:vm';

function booth(){
  const heard=[],load=[],jobs=[],events={},lex={},noop=()=>{};
  const ctx={
    currentTime:1,state:'running',resume:noop,decodeAudioData:async url=>({url,duration:160}),
    createBufferSource:()=>({connect:noop,disconnect:noop,stop(){this.stopped=true},start(_,off,len){heard.push([this.buffer.url,off,len]);jobs.push(this)}}),
    createGain:()=>({connect:noop,disconnect:noop,gain:{setValueAtTime:noop,cancelScheduledValues:noop,linearRampToValueAtTime:noop}})
  };
  const host={document:{hidden:false},window:lex,setTimeout,clearTimeout,performance,
    addEventListener:(k,fn)=>events[k]=fn,fetch:async url=>{load.push(url);return {ok:true,arrayBuffer:async()=>url}}};
  Object.defineProperty(lex,'speechSynthesis',{get(){throw Error('device voice requested')}});
  lex.EngineSound={context:()=>ctx,duck:noop};
  for(const name of ['sessions','voice_index','street_voices','voices'])runInNewContext(read('js/village/'+name+'.js','utf8'),host);
  const state={},voice=lex.KubachiVoices({},state);
  return {lex,host,state,voice,events,jobs,load,heard,ctx};
}
const tick=()=>new Promise(r=>setImmediate(r));
test('Complete natural sessions, both casts, isolated mobile cuts',()=>{
  const {lex}=booth(),files=new Map(),table=lex.KubachiSessions;
  for(const sex of ['F','M']){
    for(let i=0;i<5;i++)assert.equal(table['dvor'+i+sex].length,i<3?20:24);
    assert.equal(table['home'+sex].length,22);
    for(let i=0;i<4;i++)assert.equal(table['echo'+i+sex].length,8);
  }
  assert.equal(table.cafe.length,18);
  assert.equal(table.local.length,14);
  for(const [text,file,start,len] of Object.values(table).flat()){
    assert(text&&!text.includes('['));
    const {size,end}=files.get(file)||{size:read('site/audio/'+file+'.mp3').length,end:-100};
    assert(start>=end+100&&len>450&&start+len<size/8&&size<520000,file);
    files.set(file,{size,end:start+len});
  }
});
test('Both branches of all 24 stories are audible and keep the actor in dialogue',async()=>{
  const {voice,lex,jobs,heard}=booth();
  for(const [look,sex] of [[0,'F'],[2,'M']])for(let n=0;n<5;n++){
    const name='dvor'+n;
    for(const [i,[text,file,ms,len]] of lex.KubachiSessions[name+sex].entries()){
      assert(voice.neighbour({look,age:40,seed:3},null,{group:'lane',recording:[name,i]}),text);
      await tick();
      assert.deepEqual(heard.at(-1),['audio/'+file+'.mp3',ms/1000,len/1000]);
      assert.equal(voice.busy,'lane');
      jobs.at(-1).onended();
    }
  }
  assert.equal(heard.length,216);
});
test('Single speaker, muted/hide/cancel, no phone TTS even after missing audio',async()=>{
  const {voice,host,events,state,jobs,heard,load}=booth();
  let errors=0,stopped=0;
  assert(voice.cue('vanM',0,{group:'van',cancel:()=>stopped++}));
  await tick();
  assert.equal(voice.cue('local',0,{background:true}),false);
  assert.equal(voice.speak(2,'Нет такого дубля',{device:true,fallback:()=>errors++}),false);
  assert.equal(voice.busy,'van');
  assert(voice.cue('family',0));await tick();
  assert.equal(stopped,1);
  assert(jobs[0].stopped);
  jobs[0].onended();assert.equal(voice.busy,'family');
  host.document.hidden=true;events.visibilitychange();
  assert(!voice.busy);host.document.hidden=false;
  state.quiet=true;assert(!voice.cue('local',1));state.quiet=false;
  const before=load.length;
  assert(voice.cue('family',1));await tick();assert.equal(load.length,before);
  jobs.at(-1).onended();
  host.fetch=async()=>({ok:false});
  assert(voice.cue('cafe',0,{fallback:()=>errors++}));
  await tick();assert.equal(voice.busy,undefined);
  assert.equal(errors,2);
  assert.equal(heard.length,3);
});
