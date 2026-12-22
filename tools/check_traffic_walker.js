async page=>{
// Loopback QA only. Exercise the live input loop on a road outside the square.
const url='http://127.0.0.1:8794/?tgWebAppStartParam=square&test=traffic-walker',errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route(url,async route=>{
  const response=await route.fetch();
  let html=await response.text();
  // Optional development overlay.
  html=html.replace('  let last=0,savedAt=0,loaded=false;', '  window.qa={world,p,place,travel,motion,walk,update,h,cam,keys};let last=0,savedAt=0,loaded=false;')
    .replace('const dt=Math.min(.077,(t-last)*.001);','const dt=0;')
    .replace('if(!lighting?.(scene,camera,day,dt))','if(window.qa?.lens)window.qa.lens(camera,p,actors);if(!lighting?.(scene,camera,day,dt))');
  await route.fulfill({response,body:html});
});
await page.setViewportSize({width:880,height:500});
await page.goto(url,{waitUntil:'domcontentloaded'});
await page.unroute(url);
await page.waitForFunction(()=>window.qa?.world.ready(0,0));
await page.evaluate(()=>{
  qa.travel(0);qa.h.hour=14;
  document.getElementById('play').style.opacity=0;
  qa.world.orderCar(0);
  const a=Math.atan2(-1.1,20.5),u=Math.cos(a),v=Math.sin(a),x=53.6,z=23.74;
  qa.start=range=>{
    qa.place(x,z,a+Math.PI/2);
    qa.motion.traffic().splice(0);
    const c=qa.motion.spawn(901,x-u*range,z-v*range,a,0,6);
    c.lane={points:[[c.x,c.z],[x+11*u,z+11*v]],speed:6};c.waypoint=1;
    qa.testCar=c;qa.frame=0;
    qa.lens=(camera,p,actors)=>{
      if(actors.get('me'))actors.get('me').o.visible=true;
      const X=x+(p.hit?1.22:-.75),Z=z,Y=qa.world.ground(x,z);
      camera.position.set(X+.1,Y+1.64,Z+6.5);camera.lookAt(X,Y+.81,Z);
      camera.fov=40;camera.updateProjectionMatrix();
    };
  };
  qa.advance=n=>{
    while(qa.frame<n){qa.update(1/60);qa.frame++}
    const p=qa.p,c=qa.testCar;
    return {x:p.x,z:p.z,lift:p.lift,hit:p.hit?.age,fall:p.hit?.fall,car:c.x,speed:c.speed};
  };
  qa.start(13.25);
});
await page.waitForTimeout(600);
const states={};
const sample=async(name,n)=>{
  states[name]=await page.evaluate(n=>qa.advance(n),n);
  await page.waitForTimeout(230);
  await page.screenshot({path:'output/playwright/'+name+'.png'});
};
await sample('traffic_brake',235);
await page.evaluate(()=>qa.start(3.8));
for(const [id,n] of [['before',1],['touch',19],['down',58],['roll',128],['rise',163],['up',225]])
  await sample('traffic_'+id,n);
if(errors.length||states.traffic_brake.speed>.1||states.traffic_brake.hit||!states.traffic_down.fall||states.traffic_up.hit)
  throw Error(JSON.stringify({states,errors}));
return states;
}