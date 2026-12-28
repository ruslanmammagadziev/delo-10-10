// node tools/test_bonnet.mjs
// Run the real scene, including hit tests, input cancellation and starter, against
// a small canvas adapter. Reject invalid CSS colours like CanvasGradient does.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';

const script=['hood','bonnet'].map(name=>readFileSync(new URL('../js/village/'+name+'.js',import.meta.url),'utf8')).join('\n');
const noop=()=>{};
const gradient=()=>({addColorStop(pos,color){
  assert.ok(pos>=0&&pos<=1);
  assert.match(color,/^#[0-9a-f]{3,8}$/i);
}});
const painter=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient,
  arc(x,y,r,a,b){
    assert.ok(r>=0&&[x,y,r,a,b].every(Number.isFinite),'finite canvas arc');
  }
},{
  get:(obj,name)=>obj[name]||noop
});
const window={addEventListener:noop,removeEventListener:noop};
let frame,clock=0;
function advance(ms){
  for(let i=0;i<ms/25;i++){
    clock+=25;
    const next=frame;frame=undefined;next?.(clock);
  }
}
function open(fault,seed=13,car=0){
  const nodes={},results=[];
  const element=()=>({
    setPointerCapture:noop,getContext:()=>painter,setAttribute:noop,remove:noop,
    classList:{toggle:noop},clientWidth:393,clientHeight:750,
    getBoundingClientRect:()=>({bottom:72,top:636}),
    querySelector:key=>nodes[key]??=element()
  });
  const document={createElement:element,body:{append:noop}};
  runInNewContext(script,{window,document,devicePixelRatio:2,
    requestAnimationFrame(fn){frame=fn;return 1},cancelAnimationFrame(){frame=undefined}});
  const api=window.KubachiBonnet({fault,car,seed,onClose:()=>results.push('close'),onFixed:()=>results.push('fixed')});
  advance(150);
  const canvas=nodes.canvas;
  const press=(x,y,X=x,Y=y,cancel=false)=>{
    const e={pointerId:1,preventDefault:noop,button:0,clientX:x,clientY:y};
    canvas.onpointerdown(e);
    Object.assign(e,{clientX:X,clientY:Y});
    canvas.onpointermove(e);
    if(cancel)canvas.onpointercancel(e);else canvas.onpointerup(e);
    advance(430);
  };
  const start=()=>{nodes['[data-part=start]'].onclick();advance(1730)};
  function inspect(part){
    const [x,y]=window.KubachiEngineLayout(car).points[part];
    const k=393/740;
    press(196.5+(x-370)*k,354+(y-510)*k);
  }
  const hint=nodes['[data-part=hint]'],tip=nodes['#bn-hint'];
  assert.equal(tip.hidden,true);
  return {inspect,press,start,results,hint,tip,close:api.close};
}

for(const seed of [0,1,291491307,45103137,103,4567,291491303,6434130,2147483647,4294967295]){
  const scene=open('battery',seed);
  scene.start();assert.deepEqual(scene.results,[]);
  scene.close();scene.close();assert.deepEqual(scene.results,['close']);
}

for(let n=0;n<12;n++){
  const layout=window.KubachiEngineLayout(n);
  const marks=[],points=Object.values(layout.points).filter(Boolean);
  for(const [x,y,s] of points){
    assert.ok(x>0&&x<740&&y>82&&y<964&&s>.3);
    for(const [u,v] of points)if(x!==u||y!==v)assert.ok(Math.hypot(u-x,v-y)>110,'separate touch targets');
  }
  assert.equal(new Set(points.map(p=>p.slice(0,2).join('/'))).size,n===11?3:4);
  let last=Infinity;
  const paint=new Proxy({},{
    get:(_,type)=>(...args)=>{
      const z=args[{mark:4,shape:1,disc:3,block:4,tube:2}[type]];
      assert.ok(z<=last&&z>0,'stable back-to-front drawing order');
      last=z;
      if(type==='mark')marks.push(args[0]);
      if(type==='tube'||type==='shape'){
        assert.ok(args[0].length>=(type==='tube'?2:3));
        assert.ok(args[0].flat().every(Number.isFinite));
      }
    }
  });
  window.KubachiEngineParts(n,layout,paint);
  assert.ok(marks.length<=7,'all text fits in the 3D label texture');
  if(n===11)assert.ok(marks.some(text=>text.includes('HV')));
}

for(let car=0;car<12;car++)for(const fault of ['fuse','belt','battery','coolant']){
  if(car===11&&fault==='belt')continue;
  const {inspect,press,start,results,hint,tip,close}=open(fault,13,car);
  hint.onclick();assert.match(tip.textContent,/Проверь/);
  hint.onclick();assert.ok(tip.hidden);
  inspect(fault);
  hint.onclick();assert.match(tip.textContent,({battery:/клемму/,belt:/ремня/,fuse:/нить/,coolant:/крышку/})[fault]);
  switch(fault){
    case 'fuse':
      press(232,293);
      press(196,455,232,293); // 15 A does not fit this 10 A slot.
      start();assert.deepEqual(results,[]);
      press(110,459,232,293);break;
    case 'belt':
      press(182,331,186,445,true);
      start();assert.deepEqual(results,[]);
      press(182,331,186,445);break;
    case 'battery':
      press(117,363,89,259);
      press(88,304);press(88,304);
      start();assert.deepEqual(results,[]);
      press(88,304);break;
    case 'coolant':
      press(124,239);press(310,390);advance(1450);
      start();assert.deepEqual(results,[]);
      press(233,233);break;
  }
  assert.match(tip.textContent,/START/);
  start();close();
  assert.deepEqual(results,['fixed'],car+' '+fault);
}
console.log('Bonnet OK: 47 model/repair combinations, failed starts, cancellation, 10 seeds and one-shot completion');
