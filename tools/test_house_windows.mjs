// Use the shipped Three.js matrices and the actual rooms. Only the canvas
// paint commands are stubbed here. They don't affect geometry or projection.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import T from '../js/vendor/three.min.js';

const paint=new Proxy({}, {get:()=>()=>paint});
const ctx={document:{createElement:()=>({getContext:()=>paint})}};
ctx.window=ctx;
for(const file of ['family_estate','estate_site','house_windows','house_rooms']){
  const path=new URL('../js/village/'+file+'.js',import.meta.url);
  vm.runInNewContext(readFileSync(path,'utf8'),ctx,{filename:file});
}
const {KubachiPlot:plot,KubachiRooms:R}=ctx;
const room=R.build(T,{woven:()=>new T.Texture()},{load:()=>new T.Texture()});
const {root,glazing}=room;
root.updateMatrixWorld(true);
const camera=new T.PerspectiveCamera(64,1,.055,25000);
const panes=root.children.filter(o=>o.material?.map?.isRenderTargetTexture);
assert.equal(panes.length,6);
const bays=[[6,1.62,-.991],[-5.72,1.937,-12],[-.45,1.937,-12],[4.626,1.937,-12],[.936,2,0],[4.773,2,0]];
const match=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b);
let now=0;
for(const [i,pane] of panes.entries()){
  const [bx,by,bz]=bays[i],a=pane.rotation.y;
  const right=new T.Vector3(Math.cos(a),0,-Math.sin(a)),normal=new T.Vector3(Math.sin(a),0,Math.cos(a));
  const {width,height}=pane.geometry.parameters;
  const centre=pane.getWorldPosition(new T.Vector3());
  const pos=u=>centre.clone().addScaledVector(right,u).addScaledVector(normal,1.19);
  if(i){
    const p={ix:pane.position.x,iz:pane.position.z+normal.z*(i===1?2.77:1.34)};
    assert(R.nearWindow(p,-normal.z*Math.PI/2));
    assert(!R.nearWindow(p,normal.z*Math.PI/2));
    R.move(p,0,-normal.z*5);
    assert((p.iz-pane.position.z)*normal.z>.19);
  }
  // A ray between the bars must actually hit glass before any plaster.
  const ray=new T.Raycaster(pos(width*.137),normal.clone().negate());
  const hits=ray.intersectObjects(root.children.filter(o=>o.visible),true);
  assert(hits[0]?.object===pane,'Blocked glass '+i);
  let previous;
  for(const u of [-.22,.22]){
    camera.position.copy(pos(u));camera.position.y+=.114;
    camera.lookAt(centre);now+=2;
    assert(glazing.prepare(camera,now,1)>0);
    let seen=0;
    glazing.draw(plot,now,1,(view,target)=>{
      if(target.texture!==pane.material.map)return;
      seen++;
      const outside=(l,h,d)=>{
        const [x,z]=plot.world(bx+right.x*l-normal.x*d,bz+right.z*l-normal.z*d,0);
        return new T.Vector3(x,plot.y+by+h,z).project(view);
      };
      // Exterior corners coincide with the four UV corners even off-centre.
      for(const x of [-1,1])for(const y of [-1,1]){
        const q=outside(x*width/2,y*height/2,0);
        match(q.x,x);match(q.y,y);assert(q.z< -1,'frame was not clipped');
      }
      const landmark=outside(0,0,7);
      assert(landmark.z> -1&&landmark.z<1);
      if(previous!==undefined)assert(landmark.x>previous);
      previous=landmark.x;
    });
    assert.equal(seen,1);
    assert.equal(glazing.prepare(camera,now+1,1),0,'stationary view redrawn');
    assert(glazing.prepare(camera,now+2,0)>0,'night did not invalidate view');
  }
  glazing.release();
  assert(glazing.prepare(camera,now+3,1)>0,'stale view after re-entry');
  // Release can occur in the same frame as a camera change.
  for(const p of panes)p.visible=true;
}
// No offscreen passes when looking straight into the museum wall.
camera.position.set(-4,-498.36,-4);
camera.lookAt(-7,-498.36,-4);
assert.equal(glazing.prepare(camera,now+200,1),0);
console.log('Five windows and balcony, line of sight, wall collisions, parallax, lighting, cache and re-entry OK');
