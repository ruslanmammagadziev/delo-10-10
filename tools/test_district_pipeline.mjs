// Exercise the terrain worker source actually included in the Telegram build.
// Compare the transferred vertex streams and collision coefficients with the
// original synchronous path, including both sides of the school seam.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {runInNewContext,compileFunction} from 'node:vm';
import T from '../js/vendor/three.min.js';
const html=readFileSync('site/index.html','utf8').replaceAll('\r\n','\n');
const scripts=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>({textContent:m[1]}));
const code=scripts.find(s=>s.textContent.includes('window.KubachiStreaming=')).textContent;
const high=readFileSync('js/village/highland.js','utf8');
const slice=(a,b)=>high.slice(high.indexOf(a),high.indexOf(b,high.indexOf(a)));
const {index,regular,join}=compileFunction('const {abs,floor}=Math,mats={4:4};'+
  slice('  function index(','  function surfaceHeight(')+slice('  function joinBazaarEdges(','  async function request(')+
  'return {index,regular:regularSurface,join:joinBazaarEdges}')();
const worker={};
worker.self=worker;
class LocalWorker{
  constructor(src){runInNewContext(src,worker)}
  postMessage(data){
    worker.postMessage=(data,transfer)=>this.onmessage({data:structuredClone(data,{transfer})});
    worker.onmessage({data:structuredClone(data)});
  }
}
const window={};
compileFunction(code,['window','document','Worker','Blob','URL'])(window,{scripts},LocalWorker,
  class {constructor([s]){this.src=s}},{createObjectURL:b=>b.src,revokeObjectURL(){}});
const loader=window.KubachiStreaming.create(T,null,{phone:true},join,index,regular);
const eq=(a,b,label)=>assert(Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength)),label);
const read=key=>{
  const b=gunzipSync(readFileSync('site/highland/d'+key+'.kz'));
  return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
};
let tested=0;
for(const key of ['7_7','7_8','6_7','2_7','5_7','9_6','0_0']){
  const bytes=read(key);
  const packet=await loader.district(key,()=>bytes);
  assert(packet.prepared);
  const {KubachiCircleScene:C,KubachiLantern:L}=worker;
  const shapes=C.parse(T,C.unpack(bytes)).geometries;
  function group(entries){
    const g=new T.Group(),[x,z]=key.split('_').map(i=>i*300-2050);
    g.position.set(x,0,z);
    for(const [i,geo] of entries){
      const m=new T.Mesh(geo);m.material=i;g.add(m);
    }
    return g;
  }
  const g=group(shapes);
  L.strip(g,key,4);
  if(key==='7_7')join(shapes.get(4));
  const bake=[];
  if(key!=='9_6')L.mount(T,g,key,{4:4},false,()=>{},bake);
  for(const [entries,expected] of [[[...packet.shapes],[...shapes]],[packet.bake||[],bake]]){
    assert.equal(entries.length,expected.length);
    for(const [j,[id,geo]] of entries.entries()){
      const [k,ref]=expected[j];
      assert.equal(id,k);
      eq(geo.index.array,ref.index.array,key+' index '+id);
      for(const [n,attr] of Object.entries(geo.attributes))eq(attr.array,ref.attributes[n].array,key+' '+id+' '+n);
      tested++;
    }
  }
  const actual=await loader.collisions(group(packet.shapes),4),expected=index(g,true,true);
  for(const [a,b] of [[actual,expected],[actual.tops,expected.tops]]){
    for(const [key,list] of b){
      const cells=a.get(key);
      assert.equal(cells.length,list.length);
      for(let j=0;j<list.length;j+=7)for(let k=0;k<11;k++)assert.equal(cells[j][k],list[j][k]);
    }
  }
  if(expected.surface)eq(actual.surface.offsets,expected.surface.offsets,key+' offset');
  assert((await loader.district(key,()=>{throw Error('cache miss')})).prepared);
  console.log(key,'OK');
}
console.log(tested,'matching meshes including colours, positions, indices and normals');
