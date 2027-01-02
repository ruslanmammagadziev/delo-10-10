// Compare the fast path with the original collision-grid interpolation on
// shipped terrain. Include points just to either side of bucket boundaries.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileFunction} from 'node:vm';
import {gunzipSync} from 'node:zlib';
import T from '../js/vendor/three.min.js';
const source=name=>readFileSync('js/village/'+name+'.js','utf8');
const hooks={},mats={4:new T.MeshBasicMaterial()};
compileFunction(source('circle_scene'),['window','KUBACHI_SQUARE_META','KUBACHI_SQUARE_INLINE'])(hooks,{},null);
const C=hooks.KubachiCircleScene,src=source('highland');
const {index,terrain}=compileFunction(
  'const {floor,abs}=Math,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),KubachiPlot={};'+
  src.slice(src.indexOf('  function index('),src.indexOf('  const focus='))+
  'return {index,terrain};',['mats','tiles'])(mats,{get:()=>tile});
let tile,count=0,seed=707;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
for(const key of ['7_7','6_7','1_7','1_8']){
  const bytes=gunzipSync(readFileSync('site/highland/d'+key+'.kz'));
  const geo=C.parse(T,C.unpack(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))).geometries.get(4);
  const [X,Z]=key.split('_').map(n=>300*n-2050),g=new T.Group();
  g.position.set(X,0,Z);g.add(new T.Mesh(geo,mats[4]));
  const grid=index(g,true,false);
  if(key==='1_8'){assert(!grid.surface&&grid.size);continue}
  assert(grid.surface);assert.equal(grid.size,0);
  const ref=index(g,true,false,'reference');
  const deltas=[-2e-4,-1e-4,-1e-6,0,1e-6,1e-4,2e-4];
  const regular={grid},original={grid:ref};
  for(let i=0;i<65000;i++){
    const x=X-150+random()*300,z=Z-150+random()*300;
    const u=i%3?Math.round(x)+deltas[i%7]:x,v=i%5?Math.round(z)+deltas[Math.floor(i%49/7)]:z;
    tile=original;const result=terrain(u,v);
    tile=regular;assert.equal(terrain(u,v),result,'Ground mismatch at '+key+' '+[u,v]);count++;
  }
  console.log(key,geo.index.count/3,'faces, compact table',grid.surface.offsets.byteLength,'bytes');
}
console.log(count,'exact ground height comparisons passed');
