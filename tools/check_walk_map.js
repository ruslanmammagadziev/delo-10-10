async page=>{
// Run against tools/preview_highland.mjs via playwright-cli run-code --filename.
// Expose state only on the intercepted loopback page, with its normal tiles,
// scenery and movement controller. Never write QA hooks into the game build.
const url='http://127.0.0.1:8794/?tgWebAppStartParam=square&test=footpaths',errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route(url,async route=>{
  const response=await route.fetch();
  const html=(await response.text())
    .replace('  let last=0,savedAt=0,loaded=false;', '  window.qa={world,p,place,travel,keys,cam,update,names,spots};let last=0,savedAt=0,loaded=false;')
    .replace('const dt=Math.min(.077,(t-last)*.001);','const dt=0;');
  await route.fulfill({response,body:html});
});
await page.goto(url,{waitUntil:'domcontentloaded'});
await page.unroute(url);
await page.waitForFunction(()=>window.qa?.world.ready(0,0));
await page.evaluate(()=>{
  const {world}=qa;
  if(!window.KubachiWalk||!world.footPass||!world.walkFloor)throw Error('Rebuild with the pedestrian controller first');
  qa.travel(0);
  // Plan with a separate pedestrian, then replay the valid path with the
  // actual forward input. Do not place the player again between the two ends.
  qa.check=(x,z,a,d,speed,live=false)=>{
    const u=Math.cos(a),v=Math.sin(a),endX=x+d*u,endZ=z+d*v;
    const p=live?qa.p:{x,z,a,inside:0,lift:0,speed,car:-1};
    const walk=live?null:KubachiWalk(world,p);
    if(live){
      qa.place(x,z,a);
      qa.keys.add('KeyW');if(speed<3)qa.keys.add('ShiftLeft');
    }else walk.reset();
    let gap=0,peak=0,at=0;
    try{
      for(const sign of [1,-1]){
        if(live)qa.cam.yaw=sign>0?a:a+Math.PI;
        const n=Math.ceil(d/speed*48),dt=d/(n*speed);
        for(let i=0;i<n;i++){
          const old=p.footY;
          if(live)qa.update(dt);else walk.step(dt,sign*u*speed,sign*v*speed);
          if(!Number.isFinite(p.footY))return null;
          if(Number.isFinite(old))peak=Math.max(peak,p.footY-old);
          at++;
        }
        gap=Math.max(gap,Math.hypot(p.x-(sign>0?endX:x),p.z-(sign>0?endZ:z)));
        if(gap>.38)return null;
      }
      return {x,z,d,speed,steps:at,maxError:+gap.toFixed(3),maxRise:+peak.toFixed(3)};
    }finally{if(live)qa.keys.clear()}
  };
});
const points=await page.evaluate(()=>qa.spots.map(([x,z],i)=>({x,z,i,name:qa.names[i]})));
const load=async(x,z)=>{
  await page.evaluate(([x,z])=>qa.place(x,z,0),[x,z]);
  await page.waitForFunction(([x,z])=>qa.world.ready(x,z),[x,z]);
  await page.waitForTimeout(280);
};
const report=[],failures=[];
for(const landmark of points){
  const {x,z,i,name}=landmark;
  if(i===16)continue; // walked end to end from the bridge in check_yard_touch.js
  await load(x,z);
  const r=await page.evaluate(({x,z,i})=>{
    const speed=i%2?6.1:2.05;
    for(const d of [9,5,2.5])for(let k=0;k<24;k++){
      const a=k*Math.PI/12;
      if(!qa.check(x,z,a,d,speed))continue;
      const run=qa.check(x,z,a,d,speed,true);
      if(run)return run;
    }
  },landmark);
  if(!r)failures.push(name);else report.push({name,...r});
}
// Include the entire newly reachable strip in the south, and a transverse
// boundary in the older village. Replay across both sides of each seam.
for(const [x,z,a] of [[-2030,1093,Math.PI/2],[70,1093,Math.PI/2],[1250,1093,Math.PI/2],[-407,219,0],[-107,490,0],[792,552,0]]){
  await load(x,z);
  await page.waitForFunction(([x,z,a])=>qa.world.ready(x+15*Math.cos(a),z+15*Math.sin(a)),[x,z,a]);
  const r=await page.evaluate(([x,z,a])=>{
    for(const delta of [0,-2,2,-5,5,-9,9,-15,15,-30,30]){
      const X=x-Math.sin(a)*delta,Z=z+Math.cos(a)*delta;
      if(!qa.check(X,Z,a,15,6.1))continue;
      const run=qa.check(X,Z,a,15,6.1,true);
      if(run)return run;
    }
  },[x,z,a]);
  if(!r)failures.push([x,z]);else report.push({name:'boundary',...r});
}
if(failures.length||errors.length)throw Error(JSON.stringify({errors,failures,passed:report.length}));
return {legs:report.length*2,metres:report.reduce((s,r)=>s+2*r.d,0),report};
}