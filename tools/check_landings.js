async page=>{
// Run playwright-cli run-code --filename tools/check_landings.js on a fresh
// tools/preview_highland.mjs server. Expose the simulation on loopback only.
const url='http://127.0.0.1:8794/?tgWebAppStartParam=square&test=landings',errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route(url,async route=>{
  const response=await route.fetch();
  const html=(await response.text())
    .replace('  let last=0,savedAt=0,loaded=false;', '  window.qa={world,p,place,travel};let last=0,savedAt=0,loaded=false;')
    .replace('const dt=Math.min(.077,(t-last)*.001);','const dt=0;');
  await route.fulfill({response,body:html});
});
await page.goto(url,{waitUntil:'domcontentloaded'});
await page.unroute(url);
await page.waitForFunction(()=>window.qa?.world.ready(0,0));
await page.evaluate(()=>{qa.travel(0,true);qa.place(163,-59.5,0)});
await page.waitForTimeout(1200);
const failures=[];
let landings=0;
for(const start of [[163,-59.5,0],[43.4,24.14,5.4728],[-62.315,-24.55,5.8905],[-391.36,36.36,5.4978],[94,-9,4.7124]]){
  await page.evaluate(([x,z])=>qa.place(x,z,0),start);
  await page.waitForFunction(()=>qa.world.ready(qa.p.x,qa.p.z));
  await page.waitForTimeout(650);
  const group=await page.evaluate(([cx,cz,heading])=>{
    const w=qa.world,world={...w,atlas:{...w.atlas,routes:[]}};
    const failures=[];
    let count=0;
    for(let car=0;car<10;car++)for(let n=0;n<14;n++){
      const offset=(((n*8+car*7)%17)-8)*.71;
      const x=cx-offset*Math.sin(heading),z=cz+offset*Math.cos(heading);
      const a=heading+(n%3-1)*.12, speed=[13,16,19,22][n%4],fps=[15,24,30,60,90][(car+n)%5];
      const p={x,z,a,car,speed,inside:0};
      if(!world.pass(p,x,z))continue;
      const motion=KubachiDriveMotion(world,p);motion.reset();
      let peak=0,land=-1;
      for(let i=0;i<fps*4;i++){
        const inFlight=p.airY!=null&&!p.supported;
        motion.step(1/fps,1);
        peak=Math.max(peak,p.lift);
        if(land<0&&inFlight&&(p.airY==null||p.supported)&&peak>.36)land=i;
        if(peak<.36&&Math.abs(p.speed)<2||land>=0&&i-land>fps*1.1)break;
      }
      if(land<0)continue;
      count++;
      const at={...p};
      for(let i=0;i<fps*1.6;i++)motion.step(1/fps,-1);
      const pinned=Math.hypot(at.x-p.x,at.z-p.z)<.5&&Math.abs(at.speed)<.32&&Math.abs(p.speed)<.32;
      if(pinned||!world.pass(at,at.x,at.z)||!world.pass(p,p.x,p.z))failures.push({x,z,a,car,speed,fps});
    }
    return {count,failures};
  },start);
  if(!group.count)throw Error('No landings tested at '+start);
  landings+=group.count;failures.push(...group.failures);
}
if(errors.length||failures.length)throw Error(JSON.stringify({errors,failures,landings}));
return {landings,blocked:0};
}