async page=>{
  const errors=[],url='http://127.0.0.1:8794/?tgWebAppStartParam=square&test=rear-contact';
  await page.setViewportSize({width:760,height:483});
  const onError=e=>errors.push(e.message);page.on('pageerror',onError);
  page.on('console',m=>{if(m.type()==='error'&&m.text().includes('shader'))errors.push(m.text().slice(-200))});
  await page.route(url,async route=>{
    const response=await route.fetch();
    const body=(await response.text())
      .replace('  let last=0,savedAt=0,loaded=false;', '  window.qa={world,p,place,travel,motion,walk,update,h,cam,keys,locals,pedestrians,act};let last=0,savedAt=0,loaded=false;')
      .replace('const dt=Math.min(.077,(t-last)*.001);','const dt=0;')
      .replace('if(!lighting?.(scene,camera,day,dt))','if(window.qa?.lens)window.qa.lens(camera,p,actors);if(!lighting?.(scene,camera,day,dt))');
    await route.fulfill({response,body});
  });
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.unroute(url);
  await page.waitForFunction(()=>window.qa?.world.ready(0,0));
  await page.evaluate(()=>{
    qa.travel(0);qa.h.hour=14;
    for(const id of ['play','notify','tags'])document.getElementById(id).style.opacity=0;
    const a=Math.atan2(-1.1,20.5),u=Math.cos(a),v=Math.sin(a),x=53.6,z=23.74;
    qa.start=(car,dir=1)=>{
      qa.place(x-u*5*dir,z-v*5*dir,a);
      qa.motion.traffic().splice(0);qa.world.orderCar(car);
      Object.assign(qa.p,{hero:5,look:5,car,speed:dir*9});
      qa.motion.reset();qa.p.speed=dir*9;
      qa.pedestrians.forget('v0');
      qa.locals.splice(0,qa.locals.length,[0,x,z,x+u*dir*.001,z+v*dir*.001]);
      qa.frame=0;qa.side=false;
      qa.lens=(camera,p,actors)=>{
        const mine=actors.get('me'),guest=actors.get('v0');
        if(!mine)return;
        mine.o.visible=true;qa.style=mine.style;
        const y=mine.o.position.y;
        if(!qa.side){
          const spec=qa.world.atlas.garage[p.car],eye=p.car<10?spec[14]/1000:p.car===11?.99:1.17,seat=p.car<10?spec[13]/1000:-.21;
          camera.position.set(p.x+seat+(p.car===7?-.41:.77),y+eye+.10,p.z-1.91);
          camera.lookAt(p.x+seat-.04,y+eye-.015,p.z-.39);
          camera.fov=27;
        }else{
          const X=guest?.o.position.x||x,Z=guest?.o.position.z||z,Y=qa.world.ground(X,Z);
          camera.position.set(X+2,Y+8.4,Z-1.2);camera.lookAt(X,Y+.76,Z);camera.fov=35;
        }
        camera.updateProjectionMatrix();
      };
      qa.advance=n=>{
        qa.side=true;
        while(qa.frame<n){qa.update(1/60);qa.frame++}
        const npc=qa.pedestrians.resident({pid:'v0'},[],0);
        return [qa.frame,qa.p.x,npc.x,!!npc.hit,npc.hit?.fall,npc.hit?.forward,npc.hit?.age]
      }
    };
    Date.now=()=>0;qa.start(0);
  });
  const shot=async name=>{await page.waitForTimeout(440);await page.screenshot({path:'output/playwright/'+name+'.png'})};
  const results=[];
  for(let car=0;car<=11;car++){
    await page.evaluate(n=>qa.start(n),car);
    await page.waitForFunction(n=>qa.style?.startsWith('c'+n+'-'),car,{timeout:12000});
    await shot('driverMask'+car);
  }
  await page.evaluate(()=>qa.start(0));
  for(const k of [7,24,35,45,52,65,85,113,235]){
    results.push(await page.evaluate(k=>qa.advance(k),k));await shot('above'+k)
  }
  page.off('pageerror',onError);
  if(errors.length||results[0][3]||!results[1][4]||!results[2][5]||results.at(-1)[3])throw Error(JSON.stringify({errors,results}));
  return {errors,results}
}