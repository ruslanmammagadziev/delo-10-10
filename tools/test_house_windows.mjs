// Use the shipped Three.js matrices and the actual rooms. Only the canvas
// paint commands are stubbed here. They don't affect geometry or projection.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import T from '../js/vendor/three.min.js';

const paint=new Proxy({}, {get:()=>()=>paint});
const ctx={document:{createElement:()=>({getContext:()=>paint})}};
ctx.window=ctx;
for(const file of ['family_estate','estate_site','house_windows','house_rooms','house_facade']){
  const path=new URL('../js/village/'+file+'.js',import.meta.url);
  vm.runInNewContext(readFileSync(path,'utf8'),ctx,{filename:file});
}
const {KubachiPlot:plot,KubachiRooms:R}=ctx;
const room=R.build(T,{woven:()=>new T.Texture()},{load:()=>new T.Texture()});
const {root,glazing}=room;
root.updateMatrixWorld(true);
const camera=new T.PerspectiveCamera(64,1,.055,25000);
const panes=root.children.filter(o=>o.material?.map?.isRenderTargetTexture);
assert.equal(panes.length,7);
const bays=[[6,1.62,-.991],[-5.72,1.937,-12],[-.45,1.937,-12],[4.626,1.937,-12],[.936,2,0],[4.773,2,0],[-.208,1.91,.758]];
const match=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b);
let now=0;
for(const [i,pane] of panes.entries()){
  const [bx,by,bz]=bays[i],a=pane.rotation.y;
  const right=new T.Vector3(Math.cos(a),0,-Math.sin(a)),normal=new T.Vector3(Math.sin(a),0,Math.cos(a));
  const {width,height}=pane.geometry.parameters;
  const centre=pane.getWorldPosition(new T.Vector3());
  const pos=u=>centre.clone().addScaledVector(right,u).addScaledVector(normal,1.19);
  if(i===6){
    const p={ix:1.04,iz:-1.106};
    assert(R.nearWindow(p,0)?.cross);
    assert(!R.nearWindow(p,Math.PI));
    R.move(p,5,0);
    assert(p.ix<2.1,'Crossed the porch glass or cabinet');
  }else if(i){
    const p={ix:pane.position.x,iz:pane.position.z+normal.z*(i===1?2.77:1.34)};
    assert(R.nearWindow(p,-normal.z*Math.PI/2));
    assert(!R.nearWindow(p,normal.z*Math.PI/2));
    R.move(p,0,-normal.z*5);
    assert((p.iz-pane.position.z)*normal.z>.19);
  }
  // A ray between the bars must actually hit glass before any plaster.
  camera.position.copy(pos(width*.137));camera.lookAt(centre);
  glazing.prepare(camera,now,1);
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
  glazing.release();
}
// No offscreen passes when looking straight into the museum wall.
camera.position.set(-4,-498.36,-4);
camera.lookAt(-7,-498.36,-4);
assert.equal(glazing.prepare(camera,now+200,1),0);
console.log('Six windows and balcony, line of sight, wall collisions, parallax, lighting, cache and re-entry OK');

// Check both sides. A blind pane must stop issuing draw calls and must
// unbind its last frame, even when the previous image showed a guest.
const exterior=new T.Scene(),wall=new T.Group(),visitor=new T.Group();
wall.position.set(plot.x,plot.y,plot.z);wall.rotation.y=-plot.a;
exterior.add(wall,visitor);
const win={x:.936,y:2,z:.131,w:1.332,h:1.682,angle:0,ix:3.36,iz:0,room:3,cut:.176};
const facade=ctx.KubachiFacade(T,{root:wall,windows:[win]});
const glass=wall.children[0].children[0];
const renderer={
  dest:'canvas',shadowMap:{enabled:true},getRenderTarget(){return this.dest},
  setRenderTarget(rt){this.dest=rt},
  render(scene,view){
    assert(this.dest.isWebGLRenderTarget);
    assert.equal(visitor.parent,scene);assert.equal(root.parent,scene);
    assert(!this.shadowMap.enabled);
    for(const i of [-1,1]){
      const corner=new T.Vector3(win.ix+i*win.w/2,-500+1.72+i*win.h/2,0).project(view);
      match(corner.x,i);match(corner.y,i);
    }
    const friend=new T.Vector3(win.ix,-500+1.57,-1.2).project(view);
    assert(Math.abs(friend.x)<1&&Math.abs(friend.y)<1);
    if(this.fail)throw new Error('test restore');
  }
};
camera.position.copy(wall.localToWorld(new T.Vector3(.58,1.52,6)));
camera.lookAt(wall.localToWorld(new T.Vector3(win.x,win.y,win.z)));
const capture=()=>facade.draw(renderer,room,[visitor],1,now);
const restored=()=>{
  assert.equal(visitor.parent,exterior);
  assert.equal(renderer.dest,'canvas');assert(renderer.shadowMap.enabled);
};
now=1000;
assert.equal(facade.prepare(camera,{},1,now,true),1);
capture();restored();assert(glass.material.uniforms.roomView.value);
assert(facade.prepare(camera,{},1,now+50,true)>0,'moving guest must update');
renderer.fail=true;assert.throws(capture,/test restore/);restored();renderer.fail=false;
now+=900;
const settings={3:{dark:true,closed:true}};
room.update({roomSettings:settings,hour:22});
assert.deepEqual(room.lights[3].toArray(),[0,1]);assert.deepEqual(room.lights[7].toArray(),[1,0]);
assert.equal(facade.prepare(camera,settings,0,now,true),0);
assert.equal(glass.material.uniforms.roomView.value,null);
assert.equal(glass.material.uniforms.detail.value,0);
assert.equal(glass.material.uniforms.lit.value,0);
assert.equal(facade.prepare(camera,{},1,now+900,true,true),0,'never expose rooms awaiting shared state');
now+=2000;assert.equal(facade.prepare(camera,{},1,now,true),1);
capture();restored();assert(glass.material.uniforms.roomView.value);
facade.hide();assert.equal(glass.material.uniforms.roomView.value,null);
console.log('Street projection, guest playback, separate switches, closed curtains and renderer cleanup OK');
