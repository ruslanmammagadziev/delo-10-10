import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
const window={};
runInNewContext(readFileSync('js/village/circle.js','utf8'),{window});
let saved='',greetings=[];
const data={silver:0,bought:[],wins:[],farm:{upper:true},records:[],dance:0};
const connect=()=>window.KubachiStory(data,(i,d)=>greetings.push([i,d]),()=>{saved=JSON.stringify(data)});
let story=connect();
const use=(...a)=>story.action(...a);
assert.equal(story.count,0);
assert(!use('buy',0));assert(!use('end','cover'));assert(!use('clasp'));
assert(use('order'));assert(!use('order'));
assert(!use('find','wrong'));
const secret=story.q.signs.join('');
Object.assign(data,JSON.parse(saved));story=connect();
assert.equal(secret,story.q.signs.join(''));
assert(use('find',secret));assert(!use('find',secret));
assert.equal(data.silver,60);assert(!use('clasp'));
data.records[1]=12;data.silver+=125;
assert(use('clasp'));assert(!use('clasp'));
assert(use('buy',0));assert(use('give',0));assert(!use('give',0));
assert(use('blank'));assert(!use('blank'));
data.pattern=true;
assert(!use('prank',1));assert(use('prank',2));assert(!use('prank',3));
assert(use('dance',2));assert(!use('end','joke'));
assert(use('dance',8));assert.equal(story.count,7);
const snapshot=JSON.parse(saved);
for(const outcome of ['cover','joke']){
  Object.assign(data,structuredClone(snapshot));story=connect();
  const balance=data.silver;assert(use('end',outcome));assert(!use('end','cover'));assert(!use('end','joke'));
  assert.equal(data.silver,balance+300);assert.equal(story.count,8);
  assert(data.farm.paltar&&data.farm.upper);assert.deepEqual(greetings.at(-1),[outcome==='cover'?0:2,2]);
  Object.assign(data,JSON.parse(saved));story=connect();assert.equal(story.next[1],'yard');assert(!use('end',outcome));
}
const meta=JSON.parse(readFileSync('art/kubachi/square.json','utf8'));
for(const row of Object.values(meta.grids))assert.equal(row[2].length,89*89);
runInNewContext(readFileSync('js/village/circle_scene.js','utf8'),{window,KUBACHI_SQUARE_META:meta,KUBACHI_SQUARE_INLINE:null});
for(const key of Object.keys(meta.frames)){
  const raw=gunzipSync(readFileSync('site/circle/'+key+'.k12'));
  const smaller=gunzipSync(readFileSync('site/circle/'+key+'.kz'));
  const recovered=window.KubachiCircleScene.unpack(Uint8Array.from(smaller).buffer);
  assert(raw.equals(Buffer.from(recovered)),'lossless '+key);
  let p=0;const ids=new Set();
  while(true){
    const [id,n,t,scale]=[0,4,8,12].map(k=>raw.readUInt32LE(p+k));p+=16;if(!n)break;
    assert(scale>0&&t%3===0&&!ids.has(id));ids.add(id);
    p+=12*n;
    for(let i=0;i<t;i++){assert((n>65535?raw.readUInt32LE(p):raw.readUInt16LE(p))<n);p+=n>65535?4:2}
  }
  assert(ids.has(100));assert.equal(raw.length-p,key==='circle'?360*7*56*2:0);
  if(key==='circle')for(const h of meta.heads)assert(ids.has(120+h[5]));
}
console.log('Circle OK: save/resume, gifts, craft, performances, both endings, 7 scenes and all guest meshes.');
