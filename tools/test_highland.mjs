// Check the bytes sent to Telegram. Loading a bad sector should fail here, not halfway to the hotel.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync as read,readdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const out='site/highland/';
const context={window:{},KUBACHI_SQUARE_META:{},KUBACHI_SQUARE_INLINE:null};
vm.runInNewContext(read('js/village/circle_scene.js','utf8'),context);
const decode=context.window.KubachiCircleScene.unpack;
const index=read('site/index.html','utf8');
for(const name of ['KubachiHighland','KubachiTrip','KubachiStory','tripJoin','tripSync','KubachiEngrave','KubachiPortraits','KubachiLandscape','KubachiSky','KubachiCoachwork'])assert(index.includes(name),name);
for(const name of ['KubachiGeoScene','KubachiPeople','KubachiRunner','hero3d.js','kubachi.first-day.v0','KUBACHI_SQUARE_META'])assert(!index.includes(name),name);
const files=new Map();
for(const f of readdirSync(out)){
  if(!f.endsWith('.kz'))continue;
  const raw=gunzipSync(read(out+f));
  if(f==='skyline.kz'){
    // Quantized terrain and distant sectors have their own decoder.
    assert.equal(raw.toString('ascii',0,4),'KSL2');
    assert(raw.length>4+241*241*2);
    files.set(f,raw.length);continue;
  }
  if(/^p\d+_\d+\.kz$/.test(f)||f==='atlas.kz'){files.set(f,JSON.parse(raw));continue}
  const data=Buffer.from(decode(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)));
  const ids=new Set();
  let p=0;
  while(p<data.length){
    const [id,n,t,s]=[0,4,8,12].map(k=>data.readUInt32LE(p+k));p+=16;
    if(!n)break;
    assert(!ids.has(id)&&n<=600000&&s>0&&t%3===0&&t<=2000000,f);
    ids.add(id);p+=12*n;
    const width=n>65535?4:2;
    for(let j=0;j<t;j++,p+=width)assert(data.readUIntLE(p,width)<n,f);
  }
  assert.equal(p,data.length,f);
  files.set(f,ids);
}
assert(files.has('skyline.kz'));
for(let i=0;i<12;i++)for(let j=0;j<12;j++)assert(files.get('d'+i+'_'+j+'.kz').has(4));
for(let i=0;i<10;i++)assert.deepEqual([...files.get('auto'+i+'.kz')].sort(),i===7?[1,2,3,4]:[1,2]);
const actors=files.get('people.kz');
assert(actors.has(1)&&actors.has(2),'Left/right anatomical palm source missing');
for(let j=0;j<6;j++)for(const key of [100,110,120])assert(actors.has(key+j),'Incomplete face '+j);
for(const dir of ['studio','scape'])for(const file of readdirSync(out+dir)){
  if(file.endsWith('.webp'))assert.equal(read(out+dir+'/'+file).toString('ascii',8,12),'WEBP');
}
const atlas=files.get('atlas.kz');
for(const [i,j] of atlas.props)assert(files.has('p'+i+'_'+j+'.kz'));
assert(atlas.spots.length===15&&atlas.roads.length>2000&&atlas.buildings.length>1500);
assert(files.get('rooms.kz').has(15)&&files.get('walk.kz').has(76)&&files.get('ridge.kz').size);
console.log('Highland OK · 144 cells, 10 vehicles, 15 stops, interiors, players and scenery');
