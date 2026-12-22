// Exercise the same roof position and guided stair timing at mobile rates.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const window={};
runInNewContext(readFileSync('js/village/tower.js','utf8'),{window});
const tower=window.KubachiTower;
for(const fps of [15,24,30,60,120]){
  const p={climb:{dir:1,step:0},car:-1};
  tower.move(p,0);assert(tower.near(p));
  for(const reverse of [true,false]){
    for(let i=0;i<3*fps;i++)assert(!tower.move(p,1/fps));
    if(reverse){
      p.climb.dir=-1;
      for(let i=0;i<=3*fps;i++)tower.move(p,1/fps);
      assert.equal(p.climb.step,0);p.climb.dir=1;
    }
  }
  for(let i=0;i<8*fps;i++){
    const y=p.footY;
    if(tower.move(p,1/fps))break;
    assert(p.footY>y&&p.footY-y<.09);
  }
  assert.equal(p.climb.step,tower.N);
  p.climb=null;assert(tower.roof(p));
  assert(Math.abs(p.footY-3.04)<.001);
  p.climb={dir:-1,step:tower.N};
  for(let i=0;i<11*fps;i++)if(tower.move(p,1/fps))break;
  assert.equal(p.climb.step,0);assert(!tower.roof(p));
}
const data=gunzipSync(readFileSync('site/highland/skyline.kz'));
assert.equal(data.toString('ascii',0,4),'KSL2');
const height=(x,z)=>data.readInt16LE(4+2*(241*x+z))/16;
for(let x=0;x<241;x++)for(let z=0;z<241;z++){
  if(x)assert(Math.abs(height(x,z)-height(x-1,z))<48,'skyline east gradient');
  if(z)assert(Math.abs(height(x,z)-height(x,z-1))<48,'skyline south gradient');
}
assert(Math.abs(height(127,86)+82)<5,'upper mosque ground');
let p=4+241*241*2,count=0;
const keys=new Set();
for(;;){
  const key=data.readUInt32LE(p),n=data.readUInt32LE(p+4);p+=8;
  if(!n)break;
  assert(key<144&&!keys.has(key));
  keys.add(key);count+=n;p+=21*n;
}
assert(keys.has(7*12+8)&&keys.has(6*12+4));
assert.equal((data.length-p)%8,0);
assert(count>80000&&data.length-p>20000);
console.log('Watchtower OK, skyline triangles',count,'sectors',keys.size,'trees',(data.length-p)/8);